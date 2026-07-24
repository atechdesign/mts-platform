import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Check, Square, ArrowRight } from "lucide-react";
import { Button } from "@admin/components/ui/button";
import {
  Form,
  FormField,
  FormItem,
  FormMessage,
} from "@admin/components/ui/form";
import { cn } from "@admin/lib/utils";
import { step1Schema, type Step1FormData } from "../schemas";
import { USER_TYPES } from "../constants";
import { readDraft, writeDraft } from "../storage";

interface Step1Props {
  onNext: (data: Step1FormData) => void;
  onCancel: () => void;
}

export function Step1UserType({ onNext, onCancel }: Step1Props) {
  const draft = readDraft<Step1FormData>(1);

  const form = useForm<Step1FormData>({
    // yupResolver's input/output types disagree with Yup's `.required()`
    // narrowing on string arrays — the runtime contract is correct so we
    // pin the resolver type to keep RHF happy.
    resolver: yupResolver(step1Schema) as never,
    defaultValues: {
      selectType: draft?.selectType ?? [],
    },
    mode: "onChange",
  });

  // Auto-save draft on every change so the user can leave + resume
  useEffect(() => {
    const sub = form.watch((values) => {
      writeDraft(1, values);
    });
    return () => sub.unsubscribe();
  }, [form]);

  const onSubmit = (data: Step1FormData) => {
    writeDraft(1, data);
    onNext(data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FormField
          control={form.control}
          name="selectType"
          render={({ field }) => {
            const selected = (field.value ?? []) as string[];
            const toggle = (value: string) => {
              if (selected.includes(value)) {
                field.onChange(selected.filter((v) => v !== value));
              } else {
                field.onChange([...selected, value]);
              }
            };

            return (
              <FormItem className="space-y-3">
                <div>
                  <h3 className="text-lg font-semibold">ປະເພດຜູ້ໃຊ້ງານ</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    ກະລຸນາເລືອກປະເພດຜູ້ໃຊ້ງານ (ສາມາດເລືອກໄດ້ຫຼາຍກວ່າ 1 ລາຍການ)
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {USER_TYPES.map((type) => {
                    const isActive = selected.includes(type.value);
                    return (
                      <button
                        key={type.value}
                        type="button"
                        onClick={() => toggle(type.value)}
                        data-testid={`select-type-${type.value}`}
                        className={cn(
                          "flex items-start gap-3 rounded-xl border p-4 text-left transition-colors",
                          isActive
                            ? "border-primary bg-primary/5"
                            : "border-input hover:bg-accent",
                        )}
                      >
                        <div className="flex-1">
                          <div className="font-semibold text-foreground">
                            {type.label}
                          </div>
                          <div className="mt-1 text-sm text-muted-foreground">
                            {type.info}
                          </div>
                        </div>
                        <div
                          className={cn(
                            "mt-0.5 grid size-5 shrink-0 place-items-center rounded border",
                            isActive
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input",
                          )}
                        >
                          {isActive ? (
                            <Check className="size-3.5" />
                          ) : (
                            <Square className="size-3.5 opacity-0" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <FormMessage />
              </FormItem>
            );
          }}
        />

        <div className="mt-6 flex items-center justify-between border-t pt-5">
          <Button type="button" variant="ghost" onClick={onCancel}>
            ຍົກເລີກ
          </Button>
          <Button type="submit" disabled={!form.formState.isValid}>
            ບັນທຶກ ແລະ ໄປຂັ້ນທີ 2
            <ArrowRight />
          </Button>
        </div>
      </form>
    </Form>
  );
}
