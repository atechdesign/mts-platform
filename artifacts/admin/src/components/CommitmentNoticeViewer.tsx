import type { SavedCalculation } from "@/lib/calculationStore";

const DASH = "—";

/**
 * Read-only TaxRIS payment evidence. The active flow no longer requires a
 * TaxRIS notice upload; paid/ref fields on the calculation are the proof.
 * If a legacy record already has a TaxRIS attachment, keep it viewable below
 * the paid/ref summary.
 */
export function CommitmentNoticeViewer({
  calc,
}: {
  calc: SavedCalculation;
}) {
  const step = (calc.workflowSteps ?? []).find(
    (s) => s?.commitmentNotice?.url,
  );
  const notice = step?.commitmentNotice;
  const officialDocument = <TaxRisOfficialDocument calc={calc} />;

  if (!notice?.url) {
    return officialDocument;
  }

  const isImage = (notice.mimeType || "").startsWith("image/");
  if (isImage) {
    return (
      <div className="w-full">
        {officialDocument}
        <LegacyTaxRisAttachment fileName={notice.fileName}>
          <img
            src={notice.url}
            alt={notice.fileName}
            className="mx-auto mt-4 max-w-full h-auto border border-[#cbd5e1]"
          />
        </LegacyTaxRisAttachment>
      </div>
    );
  }

  return (
    <div className="w-full">
      {officialDocument}
      <LegacyTaxRisAttachment fileName={notice.fileName}>
        <iframe
          src={notice.url}
          title={notice.fileName}
          className="mt-4 w-full border border-[#cbd5e1]"
          style={{ height: "calc(100vh - 200px)", minHeight: 600 }}
        />
      </LegacyTaxRisAttachment>
    </div>
  );
}

function TaxRisOfficialDocument({ calc }: { calc: SavedCalculation }) {
  const paid = calc.taxrisStatus === "paid";
  const documentNumber =
    calc.verify?.taxris?.code ||
    calc.documentNumber ||
    calc.id ||
    DASH;
  const issueDate = formatLaoDate(
    calc.taxrisPaidAt || calc.certDocDate || calc.createdAt,
  );
  const paidAt = formatLaoDateTime(calc.taxrisPaidAt);
  const amount = formatMoney(
    calc.taxrisPayAmount ?? calc.grandTotalNumeric,
    calc.taxrisPayCurrency || "USD",
  );
  const companyTin = display(calc.companyTin);
  const companyPhone = display(calc.companyPhone);
  const companyAddress = display(calc.companyAddress);
  const mineral = display(calc.mineral);
  const quantity = display(calc.quantity);
  const basisRows = [
    "ອີງຕາມຂໍ້ມູນການຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດທີ່ບັນທຶກໃນລະບົບ Mineral Tracking System (MTS);",
    "ອີງຕາມສະຖານະການຊຳລະຜ່ານລະບົບ TaxRIS ແລະ ເລກອ້າງອີງການຊຳລະທີ່ລະບຸໃນຕາຕະລາງດ້ານລຸ່ມ;",
    "ອີງຕາມຂໍ້ມູນການກວດສອບໃນລະບົບຂອງເຈົ້າໜ້າທີ່ ເພື່ອນຳໃຊ້ເປັນເອກະສານປະກອບການອອກໃບຢັ້ງຢືນ.",
  ];
  const paymentRows: Array<[string, string, string]> = [
    ["1", "ສະຖານະການຊຳລະ", paid ? "ຊຳລະສຳເລັດ" : "ລໍຖ້າຊຳລະ"],
    ["2", "Payment Ref", display(calc.taxrisPaymentRef)],
    ["3", "Barcode", display(calc.taxrisBarcode)],
    ["4", "Tracking Number", display(calc.taxrisTrackingNumber)],
    ["5", "ວັນທີຊຳລະ", paidAt],
    ["6", "ຈຳນວນເງິນທີ່ຊຳລະ", amount],
  ];
  const calculationRows: Array<[string, string]> = [
    ["ເລກທີເອກະສານ MTS", display(calc.documentNumber || calc.id)],
    ["ບໍລິສັດ", display(calc.company)],
    ["ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ", companyTin],
    ["ເບີໂທ", companyPhone],
    ["ທີ່ຢູ່", companyAddress],
    ["ປະເພດແຮ່", mineral],
    ["ປະລິມານ", quantity],
  ];

  return (
    <article className="w-full bg-white dark:bg-[#1a1d2e] text-[#111111] dark:bg-white dark:bg-[#1a1d2e] dark:text-[#111111] font-[NotoSansLao,system-ui,sans-serif] leading-relaxed">
      <header className="text-center">
        <img
          src="/lao-emblem.webp"
          alt="Lao PDR emblem"
          className="mx-auto h-14 w-14 object-contain"
        />
        <p className="mt-1.5 text-[13px] font-bold">
          ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
        </p>
        <p className="text-[12px] font-semibold">
          ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນະຖາວອນ
        </p>
      </header>

      <section className="mt-4 grid grid-cols-2 gap-8 text-[11px]">
        <div className="space-y-1">
          <p className="font-semibold">ກະຊວງໂຍທາທິການ ແລະ ຂົນສົ່ງ</p>
          <p>ລະບົບຕິດຕາມແຮ່ທາດ (MTS)</p>
        </div>
        <div className="space-y-1 text-right">
          <p>
            ເລກທີ:{" "}
            <span className="inline-block min-w-36 border-b border-dotted border-[#111111] text-center font-semibold">
              {documentNumber}
            </span>
          </p>
          <p>
            ວັນທີ:{" "}
            <span className="inline-block min-w-36 border-b border-dotted border-[#111111] text-center">
              {issueDate}
            </span>
          </p>
        </div>
      </section>

      <section className="mt-4 text-center">
        <h1 className="text-[18px] font-bold">
          ໃບຢັ້ງຢືນຫຼັກຖານການຊຳລະ TaxRIS
        </h1>
        <p className="mt-0.5 text-[12px] font-semibold">
          ສຳລັບຄ່າຊັບພະຍາກອນແຮ່ທາດ
        </p>
      </section>

      <section className="mt-4 space-y-1 text-[11px]">
        {basisRows.map((text) => (
          <p key={text}>- {text}</p>
        ))}
      </section>

      <p className="mt-4 text-[11px] indent-8">
        ລະບົບຕິດຕາມແຮ່ທາດ ຂໍຢືນຢັນວ່າ{" "}
        <strong>{display(calc.company)}</strong> ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ{" "}
        <strong>{companyTin}</strong> ໄດ້ມີຂໍ້ມູນການຊຳລະຜ່ານ TaxRIS
        ຕາມລາຍລະອຽດດັ່ງຕໍ່ໄປນີ້:
      </p>

      <section className="mt-4">
        <p className="mb-1.5 text-[11px] font-bold underline">
          ລາຍລະອຽດການຊຳລະ
        </p>
        <table className="w-full border-collapse text-[10.5px]">
          <thead>
            <tr className="bg-[#f7f7f7] dark:bg-[#f7f7f7]">
              <th className="w-12 border border-[#111111] px-2 py-1.5 text-center font-bold">
                ລ/ດ
              </th>
              <th className="border border-[#111111] px-2 py-1.5 text-center font-bold">
                ລາຍການ
              </th>
              <th className="border border-[#111111] px-2 py-1.5 text-center font-bold">
                ລາຍລະອຽດ
              </th>
            </tr>
          </thead>
          <tbody>
            {paymentRows.map(([index, label, value]) => (
              <tr key={index}>
                <td className="border border-[#111111] px-2 py-1.5 text-center">
                  {index}
                </td>
                <td className="border border-[#111111] px-2 py-1.5 font-semibold">
                  {label}
                </td>
                <td className="border border-[#111111] px-2 py-1.5 font-semibold break-words">
                  {value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-4">
        <p className="mb-1.5 text-[11px] font-bold underline">
          ຂໍ້ມູນອ້າງອີງຈາກລະບົບ
        </p>
        <div className="grid grid-cols-2 border-l border-t border-[#111111] text-[10.5px]">
          {calculationRows.map(([label, value]) => (
            <div key={label} className="contents">
              <div className="border-r border-b border-[#111111] bg-[#f7f7f7] px-2 py-1 font-semibold dark:bg-[#f7f7f7]">
                {label}
              </div>
              <div className="border-r border-b border-[#111111] px-2 py-1 break-words">
                {value}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-4 text-[10.5px] leading-5">
        <p className="font-bold underline">ໝາຍເຫດ:</p>
        <p>
          - ເອກະສານສະບັບນີ້ຖືກສ້າງຈາກຂໍ້ມູນໃນລະບົບ MTS ແລະ TaxRIS
          ເພື່ອນຳໃຊ້ເປັນຫຼັກຖານປະກອບການດຳເນີນງານ.
        </p>
        <p>
          - ຖ້າຂໍ້ມູນການຊຳລະຍັງບໍ່ຄົບຖ້ວນ
          ໃຫ້ເຈົ້າໜ້າທີ່ກວດສອບສະຖານະ TaxRIS ອີກຄັ້ງກ່ອນນຳໃຊ້ເອກະສານ.
        </p>
      </section>

      <footer className="mt-6 grid grid-cols-3 gap-6 text-center text-[10.5px]">
        <SignatureBlock title="ຜູ້ກວດສອບ" />
        <SignatureBlock title="ປະທັບຕາ" stamp />
        <SignatureBlock title="ຜູ້ອະນຸມັດ" />
      </footer>
    </article>
  );
}

function SignatureBlock({
  title,
  stamp = false,
}: {
  title: string;
  stamp?: boolean;
}) {
  return (
    <div className="min-h-24">
      <p className="font-bold">{title}</p>
      {stamp ? (
        <div className="mx-auto mt-3 flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-[#ef4444] text-[9.5px] text-[#9a1b1b] dark:text-[#9a1b1b]">
          ປະທັບຕາ
        </div>
      ) : (
        <>
          <div className="mt-9 border-b border-dotted border-[#111111]" />
          <p className="mt-2">(................................)</p>
        </>
      )}
    </div>
  );
}

function LegacyTaxRisAttachment({
  fileName,
  children,
}: {
  fileName: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8 border-t border-dashed border-[#cbd5e1] pt-4 print:hidden">
      <p className="text-center text-[11px] font-semibold text-[#475569]">
        ໄຟລ໌ TaxRIS ເກົ່າທີ່ເຄີຍແນບໄວ້: {fileName}
      </p>
      {children}
    </section>
  );
}

function display(value: string | number | null | undefined) {
  if (value === null || value === undefined) return DASH;
  const text = String(value).trim();
  return text.length > 0 ? text : DASH;
}

function formatMoney(value: number | string, currency: string) {
  const v = Number(String(value).replace(/,/g, ""));
  if (!Number.isFinite(v)) return DASH;
  const formatted = v.toLocaleString("en-US", {
    minimumFractionDigits: v % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currency}`;
}

function formatLaoDate(raw: string | null | undefined) {
  const date = parseDate(raw);
  if (!date) return DASH;
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function formatLaoDateTime(raw: string | null | undefined) {
  const date = parseDate(raw);
  if (!date) return DASH;
  return `${formatLaoDate(raw)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function parseDate(raw: string | null | undefined) {
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

export default CommitmentNoticeViewer;
