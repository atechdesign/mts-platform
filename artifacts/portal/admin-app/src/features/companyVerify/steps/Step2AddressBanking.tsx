import { useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { ArrowLeft, ArrowRight, Plus, Trash2, MapPin } from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@admin/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@admin/components/ui/form";
import { step2Schema, type Step2FormData } from "../schemas";
import {
  COUNTRY_CODES,
  BANK_LIST,
  BANK_ACCOUNT_TYPES,
  CURRENCY_LIST,
} from "../constants";
import { readDraft, writeDraft } from "../storage";

interface Step2Props {
  onNext: (data: Step2FormData) => void;
  onBack: () => void;
}

const EMPTY_OFFICE = {
  office_name: "",
  address: "",
  country_code: "+856",
  phone: "",
  email: "",
};

const EMPTY_BANK = {
  bank_name: "",
  account_type: "",
  account_name: "",
  currency: "USD",
  account_number: "",
};

export function Step2AddressBanking({ onNext, onBack }: Step2Props) {
  const draft = readDraft<Step2FormData>(2);

  const form = useForm<Step2FormData>({
    resolver: yupResolver(step2Schema) as never,
    defaultValues: {
      headquarters_address: draft?.headquarters_address ?? "",
      website: draft?.website ?? "",
      country_code: draft?.country_code ?? "+856",
      phone: draft?.phone ?? "",
      email: draft?.email ?? "",
      local_offices: draft?.local_offices ?? [],
      import_export_accounts: draft?.import_export_accounts ?? [{ ...EMPTY_BANK }],
      guarantee_accounts: draft?.guarantee_accounts ?? [{ ...EMPTY_BANK }],
    },
    mode: "onChange",
  });

  const offices = useFieldArray({ control: form.control, name: "local_offices" });
  const importExport = useFieldArray({
    control: form.control,
    name: "import_export_accounts",
  });
  const guarantee = useFieldArray({
    control: form.control,
    name: "guarantee_accounts",
  });

  // Auto-save on every change
  useEffect(() => {
    const sub = form.watch((values) => writeDraft(2, values));
    return () => sub.unsubscribe();
  }, [form]);

  const onSubmit = (data: Step2FormData) => {
    writeDraft(2, data);
    onNext(data);
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="space-y-8"
      >
        {/* ────────── Headquarters ────────── */}
        <section>
          <SectionHeading
            title="ສຳນັກງານໃຫຍ່ (Headquarters)"
            subtitle="ທີ່ຢູ່ຫຼັກ ແລະ ຊ່ອງທາງຕິດຕໍ່ຂອງບໍລິສັດ"
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="headquarters_address"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>
                    ທີ່ຢູ່ສຳນັກງານໃຫຍ່ <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="ບ້ານ, ເມືອງ, ແຂວງ"
                      {...field}
                      value={field.value ?? ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="website"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ເວັບໄຊທ໌</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="https://..."
                      {...field}
                      value={field.value ?? ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-3 gap-2">
              <FormField
                control={form.control}
                name="country_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      ລະຫັດ <span className="text-destructive">*</span>
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="—" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {COUNTRY_CODES.map((c) => (
                          <SelectItem key={c.value} value={c.value}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>
                      ເບີໂທ <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="2055123456"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>
                    ອີເມວ <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="contact@company.com"
                      {...field}
                      value={field.value ?? ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Mock map placeholder — real map picker comes from MapPolygonPicker */}
          <div className="mt-3 grid h-40 place-items-center rounded-lg border bg-gradient-to-br from-blue-50 to-blue-100 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <MapPin className="size-4" />
              ປັກໝຸດສະຖານທີ່ໃນແຜນທີ່ (Map picker integration TBD)
            </div>
          </div>
        </section>

        {/* ────────── Local Offices (dynamic array) ────────── */}
        <section>
          <SectionHeading
            title="ສຳນັກງານສາຂາ (Local Offices)"
            subtitle="ບໍ່ບັງຄັບ — ເພີ່ມໃນກໍລະນີມີຫຼາຍສາຂາ"
          />
          <div className="space-y-3">
            {offices.fields.map((row, idx) => (
              <ArrayRow
                key={row.id}
                onRemove={() => offices.remove(idx)}
                title={`ສາຂາທີ ${idx + 1}`}
              >
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name={`local_offices.${idx}.office_name`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>ຊື່ສາຂາ</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value ?? ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`local_offices.${idx}.address`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>ທີ່ຢູ່ສາຂາ</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value ?? ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`local_offices.${idx}.phone`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>ເບີໂທ</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value ?? ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`local_offices.${idx}.email`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>ອີເມວ</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </ArrayRow>
            ))}
            <AddButton
              label="ເພີ່ມສາຂາ"
              onClick={() => offices.append({ ...EMPTY_OFFICE })}
            />
          </div>
        </section>

        {/* ────────── Import/Export Bank Accounts ────────── */}
        <BankAccountsSection
          title="ບັນຊີທະນາຄານ — ນຳເຂົ້າ ແລະ ສົ່ງອອກ"
          subtitle="ຕ້ອງມີຢ່າງໜ້ອຍ 1 ບັນຊີ"
          fields={importExport.fields}
          onAdd={() => importExport.append({ ...EMPTY_BANK })}
          onRemove={(i) => importExport.remove(i)}
          fieldName="import_export_accounts"
          form={form}
        />

        {/* ────────── Guarantee Accounts ────────── */}
        <BankAccountsSection
          title="ບັນຊີທະນາຄານ — ເງິນຄ້ຳປະກັນ"
          subtitle="ຕ້ອງມີຢ່າງໜ້ອຍ 1 ບັນຊີ"
          fields={guarantee.fields}
          onAdd={() => guarantee.append({ ...EMPTY_BANK })}
          onRemove={(i) => guarantee.remove(i)}
          fieldName="guarantee_accounts"
          form={form}
        />

        {/* ────────── Footer ────────── */}
        <div className="flex items-center justify-between border-t pt-5">
          <Button type="button" variant="ghost" onClick={onBack}>
            <ArrowLeft />
            ກັບຂັ້ນທີ 1
          </Button>
          <Button type="submit">
            ບັນທຶກ ແລະ ໄປຂັ້ນທີ 3
            <ArrowRight />
          </Button>
        </div>
      </form>
    </Form>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────────────

function SectionHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-4 border-b border-dashed pb-2">
      <h4 className="font-semibold">{title}</h4>
      {subtitle && (
        <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
      )}
    </div>
  );
}

function ArrayRow({
  title,
  onRemove,
  children,
}: {
  title: string;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRemove}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
      {children}
    </div>
  );
}

function AddButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary/40 px-4 py-2.5 text-sm font-semibold text-primary hover:border-primary hover:bg-primary/5"
    >
      <Plus className="size-4" />
      {label}
    </button>
  );
}

interface BankSectionProps {
  title: string;
  subtitle: string;
  fields: { id: string }[];
  onAdd: () => void;
  onRemove: (i: number) => void;
  fieldName: "import_export_accounts" | "guarantee_accounts";
  // RHF's UseFormReturn type is huge; using `any` here as the section is
  // tightly bound to Step2FormData and the field paths are statically known.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  form: any;
}

function BankAccountsSection({
  title,
  subtitle,
  fields,
  onAdd,
  onRemove,
  fieldName,
  form,
}: BankSectionProps) {
  return (
    <section>
      <SectionHeading title={title} subtitle={subtitle} />
      <div className="space-y-3">
        {fields.map((row, idx) => (
          <ArrayRow
            key={row.id}
            onRemove={() => onRemove(idx)}
            title={`ບັນຊີທີ ${idx + 1}`}
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <FormField
                control={form.control}
                name={`${fieldName}.${idx}.bank_name`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      ທະນາຄານ <span className="text-destructive">*</span>
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="ເລືອກທະນາຄານ" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {BANK_LIST.map((b) => (
                          <SelectItem key={b.value} value={b.value}>
                            {b.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`${fieldName}.${idx}.account_type`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      ປະເພດບັນຊີ <span className="text-destructive">*</span>
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="ເລືອກປະເພດ" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {BANK_ACCOUNT_TYPES.map((t) => (
                          <SelectItem key={t.value} value={t.value}>
                            {t.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`${fieldName}.${idx}.currency`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      ສະກຸນເງິນ <span className="text-destructive">*</span>
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="—" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CURRENCY_LIST.map((c) => (
                          <SelectItem key={c.value} value={c.value}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`${fieldName}.${idx}.account_name`}
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>
                      ຊື່ບັນຊີ <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`${fieldName}.${idx}.account_number`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      ເລກບັນຊີ <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </ArrayRow>
        ))}
        <AddButton label="ເພີ່ມບັນຊີ" onClick={onAdd} />
      </div>
    </section>
  );
}
