import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ClipboardCheckIcon,
  CopyPlusIcon,
  EyeIcon,
  EyeOffIcon,
  LayersIcon,
  Loader2Icon,
  PlusIcon,
  SaveIcon,
  SmartphoneIcon,
  Trash2Icon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ROLE_PERMS_KEY } from "@/lib/moduleConfig";
import {
  MANIFEST_INSPECTION_TEMPLATE_QUERY_KEY,
  createManifestInspectionTemplate,
  fetchManifestInspectionTemplates,
  normalizeTemplateItem,
  updateManifestInspectionTemplate,
  type ChecklistInputType,
  type ManifestInspectionChecklistItem,
  type ManifestInspectionTemplate,
  type SaveManifestInspectionTemplateInput,
} from "@/lib/transportManifestInspectionTemplates";

type DraftTemplate = SaveManifestInspectionTemplateInput & {
  version?: number;
};

const INPUT_TYPES: { value: ChecklistInputType; label: string }[] = [
  { value: "pass_fail", label: "Pass / Fail" },
  { value: "number", label: "Number" },
  { value: "text", label: "Text" },
  { value: "photo", label: "Photo" },
];
const CHECKPOINT_TEMPLATE_CONFIGURE_KEY = "checkpoint.template.configure";

function readCurrentRoleKey(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("mts_auth");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { roleKey?: string; role?: string };
    return parsed.roleKey || parsed.role || null;
  } catch {
    return null;
  }
}

function canConfigureCheckpointTemplates(): boolean {
  if (typeof window === "undefined") return false;
  const roleKey = readCurrentRoleKey();
  if (!roleKey) return false;
  try {
    const raw = localStorage.getItem(ROLE_PERMS_KEY);
    const rows = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(rows)) return false;
    const row = rows.find((entry) => entry?.roleName === roleKey);
    return Array.isArray(row?.permissionKeys)
      ? row.permissionKeys.includes(CHECKPOINT_TEMPLATE_CONFIGURE_KEY)
      : false;
  } catch {
    return false;
  }
}

function makeBlankItem(index: number): ManifestInspectionChecklistItem {
  return normalizeTemplateItem(
    {
      key: `checkpoint_item_${index + 1}`,
      labelLao: `ລາຍການກວດ ${index + 1}`,
      labelEn: `Checklist item ${index + 1}`,
      inputType: "pass_fail",
      required: true,
      blocksClearanceOnFail: false,
    },
    index,
  );
}

function draftFromTemplate(
  template?: ManifestInspectionTemplate | null,
): DraftTemplate {
  if (!template) {
    return {
      id: "",
      nameLao: "ແບບກວດໃບກຳກັບການຂົນສົ່ງ",
      nameEn: "Transport Manifest Checkpoint Inspection",
      checkpointCode: null,
      isActive: true,
      isDefault: false,
      items: [makeBlankItem(0)],
    };
  }

  return {
    id: template.id,
    nameLao: template.nameLao,
    nameEn: template.nameEn,
    checkpointCode: template.checkpointCode,
    isActive: template.isActive,
    isDefault: template.isDefault,
    version: template.version,
    items: template.items.map((item, index) => normalizeTemplateItem(item, index)),
  };
}

// Derive the next template id when saving a new version. `..._v1` → `..._v2`;
// anything else gets a `_v<n>` suffix. The old row is left intact so past
// inspections (which snapshot their template version) keep resolving.
function nextVersionId(id: string, version: number): string {
  const match = id.match(/^(.*_v)(\d+)$/);
  if (match) return `${match[1]}${Number(match[2]) + 1}`;
  const base = id.replace(/_v\d+$/, "") || id;
  return `${base}_v${version + 1}`;
}

function normalizeDraft(draft: DraftTemplate): SaveManifestInspectionTemplateInput {
  return {
    id: draft.id?.trim() || undefined,
    nameLao: draft.nameLao.trim(),
    nameEn: draft.nameEn?.trim() || "",
    checkpointCode: draft.checkpointCode?.trim() || null,
    isActive: draft.isActive,
    isDefault: draft.isDefault,
    items: draft.items.map((item, index) => normalizeTemplateItem(item, index)),
  };
}

export function ManifestInspectionTemplatesTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const hasTemplatePermission = canConfigureCheckpointTemplates();
  const [selectedId, setSelectedId] = useState<string | "new">("new");
  const [draft, setDraft] = useState<DraftTemplate>(() => draftFromTemplate(null));

  const { data: templates = [], isLoading, error } = useQuery({
    queryKey: MANIFEST_INSPECTION_TEMPLATE_QUERY_KEY,
    queryFn: fetchManifestInspectionTemplates,
  });

  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === selectedId) || null,
    [templates, selectedId],
  );

  useEffect(() => {
    if (selectedId === "new") {
      setDraft(draftFromTemplate(null));
      return;
    }
    if (selectedTemplate) setDraft(draftFromTemplate(selectedTemplate));
  }, [selectedId, selectedTemplate]);

  useEffect(() => {
    if (selectedId !== "new" || templates.length === 0) return;
    const defaultTemplate =
      templates.find((template) => template.isDefault) || templates[0];
    if (defaultTemplate) setSelectedId(defaultTemplate.id);
  }, [selectedId, templates]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const input = normalizeDraft(draft);
      if (!input.nameLao) throw new Error("Template Lao name is required");
      if (input.items.length === 0) throw new Error("At least one checklist item is required");
      if (selectedId === "new") return createManifestInspectionTemplate(input);
      return updateManifestInspectionTemplate(String(selectedId), input);
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({
        queryKey: MANIFEST_INSPECTION_TEMPLATE_QUERY_KEY,
      });
      setSelectedId(saved.id);
      toast({
        title: "ບັນທຶກແລ້ວ",
        description: "Checklist template ຖືກອັບເດດສຳເລັດ",
      });
    },
    onError: (err) => {
      toast({
        title: "ບັນທຶກບໍ່ສຳເລັດ",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    },
  });

  const saveAsNewVersionMutation = useMutation({
    mutationFn: async () => {
      const input = normalizeDraft(draft);
      if (!input.nameLao) throw new Error("Template Lao name is required");
      if (input.items.length === 0)
        throw new Error("At least one checklist item is required");
      const baseVersion = selectedTemplate?.version ?? draft.version ?? 1;
      return createManifestInspectionTemplate({
        ...input,
        id: nextVersionId(String(selectedId), baseVersion),
        version: baseVersion + 1,
      });
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({
        queryKey: MANIFEST_INSPECTION_TEMPLATE_QUERY_KEY,
      });
      setSelectedId(saved.id);
      toast({
        title: "ສ້າງເວີຊັນໃໝ່ແລ້ວ",
        description: `Template ${saved.id} (v${saved.version})`,
      });
    },
    onError: (err) => {
      toast({
        title: "ບັນທຶກເວີຊັນໃໝ່ບໍ່ສຳເລັດ",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    },
  });

  const updateChecklistItem = (
    index: number,
    patch: Partial<ManifestInspectionChecklistItem>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === index ? normalizeTemplateItem({ ...item, ...patch }, i) : item,
      ),
    }));
  };

  const addChecklistItem = () => {
    setDraft((prev) => ({
      ...prev,
      items: [...prev.items, makeBlankItem(prev.items.length)],
    }));
  };

  const removeChecklistItem = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const moveChecklistItem = (index: number, direction: -1 | 1) => {
    setDraft((prev) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.items.length) return prev;
      const items = [...prev.items];
      const [item] = items.splice(index, 1);
      items.splice(nextIndex, 0, item);
      return { ...prev, items };
    });
  };

  // Items the mobile checklist would actually render (disabled ones hidden).
  const previewItems = draft.items.filter((item) => item.enabled !== false);
  const savingAny = saveMutation.isPending || saveAsNewVersionMutation.isPending;

  if (!hasTemplatePermission) {
    return (
      <Card className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
        <div className="flex items-start gap-3">
          <ClipboardCheckIcon className="mt-0.5 size-5 shrink-0" />
          <div>
            <h2 className="text-sm font-bold">ບໍ່ມີສິດຈັດການ Checklist Template</h2>
            <p className="mt-1 text-sm">
              Role ນີ້ຕ້ອງມີ permission key{" "}
              <span className="font-mono">{CHECKPOINT_TEMPLATE_CONFIGURE_KEY}</span>
              {" "}ກ່ອນຈຶ່ງຈະເຂົ້າໜ້ານີ້ໄດ້.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)] gap-4">
      <Card className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#16192a] p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
              ແບບ Checklist
            </h2>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              Transport manifest checkpoint
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setSelectedId("new")}
            className="gap-1.5"
          >
            <PlusIcon className="size-4" />
            ໃໝ່
          </Button>
        </div>

        <div className="mt-4 space-y-2">
          {isLoading ? (
            <div className="h-24 rounded-lg border border-dashed border-[#cbd5e1] flex items-center justify-center text-sm text-[#64748b]">
              <Loader2Icon className="size-4 mr-2 animate-spin" />
              Loading
            </div>
          ) : error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error instanceof Error ? error.message : "Failed to load templates"}
            </div>
          ) : (
            templates.map((template) => {
              const active = selectedId === template.id;
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => setSelectedId(template.id)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#1e1b4b]/40"
                      : "border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#20243a]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#1e293b] dark:text-white">
                        {template.nameLao}
                      </p>
                      <p className="truncate text-xs text-[#64748b] dark:text-[#94a3b8]">
                        v{template.version} · {template.items.length} items
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {template.isDefault && <Badge>Default</Badge>}
                      <Badge variant={template.isActive ? "default" : "secondary"}>
                        {template.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </Card>

      <Card className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#16192a] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="size-10 rounded-lg bg-[#eef2ff] dark:bg-[#1e1b4b] flex items-center justify-center shrink-0">
              <ClipboardCheckIcon className="size-5 text-[#4f46e5]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
                {selectedId === "new" ? "ສ້າງ Template ໃໝ່" : draft.nameLao}
              </h2>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                {selectedId === "new"
                  ? "ກຳນົດ checklist ສຳລັບເຈົ້າໜ້າທີ່ດ່ານ"
                  : `Template ID: ${selectedId}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDraft(draftFromTemplate(selectedTemplate))}
              disabled={savingAny}
            >
              Reset
            </Button>
            {selectedId !== "new" && (
              <Button
                type="button"
                variant="outline"
                onClick={() => saveAsNewVersionMutation.mutate()}
                disabled={savingAny}
                className="gap-2"
                title="ສ້າງ template ໃໝ່ (version +1) ໂດຍບໍ່ແກ້ຂອງເກົ່າ"
              >
                {saveAsNewVersionMutation.isPending ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <LayersIcon className="size-4" />
                )}
                ບັນທຶກເປັນເວີຊັນໃໝ່
              </Button>
            )}
            <Button
              type="button"
              onClick={() => saveMutation.mutate()}
              disabled={savingAny}
              className="gap-2"
            >
              {saveMutation.isPending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <SaveIcon className="size-4" />
              )}
              ບັນທຶກ
            </Button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs font-medium text-[#64748b]">Template ID</span>
            <Input
              value={draft.id || ""}
              disabled={selectedId !== "new"}
              onChange={(e) => setDraft((prev) => ({ ...prev, id: e.target.value }))}
              placeholder="transport_manifest_checkpoint_v2"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-[#64748b]">Checkpoint code</span>
            <Input
              value={draft.checkpointCode || ""}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, checkpointCode: e.target.value }))
              }
              placeholder="Optional, e.g. CP-SVK"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-[#64748b]">ຊື່ Lao</span>
            <Input
              value={draft.nameLao}
              onChange={(e) => setDraft((prev) => ({ ...prev, nameLao: e.target.value }))}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-[#64748b]">Name English</span>
            <Input
              value={draft.nameEn || ""}
              onChange={(e) => setDraft((prev) => ({ ...prev, nameEn: e.target.value }))}
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-[#334155] dark:text-[#cbd5e1]">
            <input
              type="checkbox"
              checked={draft.isActive}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, isActive: e.target.checked }))
              }
              className="size-4 accent-[#4f46e5]"
            />
            Active
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-[#334155] dark:text-[#cbd5e1]">
            <input
              type="checkbox"
              checked={draft.isDefault}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, isDefault: e.target.checked }))
              }
              className="size-4 accent-[#4f46e5]"
            />
            Default template
          </label>
          {draft.version && (
            <Badge variant="outline" className="ml-auto">
              Version {draft.version}
            </Badge>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
              Checklist items
            </h3>
            <p className="text-xs text-[#64748b]">
              ກຳນົດລາຍການກວດ ແລະ ການ block ຖ້າບໍ່ຜ່ານ
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={addChecklistItem}
            className="gap-2"
          >
            <CopyPlusIcon className="size-4" />
            Add item
          </Button>
        </div>

        <div className="mt-3 space-y-3">
          {draft.items.map((item, index) => (
            <div
              key={`${item.key}-${index}`}
              className={`rounded-lg border p-3 transition-opacity ${
                item.enabled === false
                  ? "border-dashed border-[#cbd5e1] dark:border-[#2d3348] bg-[#f1f5f9] dark:bg-[#0f111a] opacity-60"
                  : "border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]"
              }`}
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div className="grid size-7 place-items-center rounded-md bg-white dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] text-xs font-bold text-[#4f46e5]">
                    {index + 1}
                  </div>
                  {item.enabled === false && (
                    <span className="text-[9px] font-semibold uppercase tracking-wide text-[#94a3b8]">
                      ປິດ
                    </span>
                  )}
                </div>
                <div className="grid flex-1 grid-cols-1 md:grid-cols-2 xl:grid-cols-[1fr_1fr_170px] gap-3 min-w-0">
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-[#64748b]">Key</span>
                    <Input
                      value={item.key}
                      onChange={(e) => updateChecklistItem(index, { key: e.target.value })}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-[#64748b]">ປ້າຍ Lao</span>
                    <Input
                      value={item.labelLao}
                      onChange={(e) =>
                        updateChecklistItem(index, { labelLao: e.target.value })
                      }
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-[#64748b]">Input</span>
                    <select
                      value={item.inputType}
                      onChange={(e) =>
                        updateChecklistItem(index, {
                          inputType: e.target.value as ChecklistInputType,
                        })
                      }
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
                    >
                      {INPUT_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 md:col-span-2 xl:col-span-1">
                    <span className="text-xs font-medium text-[#64748b]">Label English</span>
                    <Input
                      value={item.labelEn}
                      onChange={(e) =>
                        updateChecklistItem(index, { labelEn: e.target.value })
                      }
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-4 md:col-span-2">
                    <label className="inline-flex items-center gap-2 text-sm text-[#334155] dark:text-[#cbd5e1]">
                      <input
                        type="checkbox"
                        checked={item.required}
                        onChange={(e) =>
                          updateChecklistItem(index, { required: e.target.checked })
                        }
                        className="size-4 accent-[#4f46e5]"
                      />
                      Required
                    </label>
                    <label className="inline-flex items-center gap-2 text-sm text-[#334155] dark:text-[#cbd5e1]">
                      <input
                        type="checkbox"
                        checked={item.blocksClearanceOnFail}
                        onChange={(e) =>
                          updateChecklistItem(index, {
                            blocksClearanceOnFail: e.target.checked,
                          })
                        }
                        className="size-4 accent-[#4f46e5]"
                      />
                      Block clearance on fail
                    </label>
                  </div>
                </div>
                <div className="flex items-center gap-1 self-end lg:self-start">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => moveChecklistItem(index, -1)}
                    disabled={index === 0}
                    aria-label="Move item up"
                  >
                    <ArrowUpIcon className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => moveChecklistItem(index, 1)}
                    disabled={index === draft.items.length - 1}
                    aria-label="Move item down"
                  >
                    <ArrowDownIcon className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() =>
                      updateChecklistItem(index, { enabled: item.enabled === false })
                    }
                    aria-label={
                      item.enabled === false ? "Enable item" : "Disable item"
                    }
                    title={
                      item.enabled === false
                        ? "ເປີດໃຊ້ລາຍການ"
                        : "ປິດການໃຊ້ (ບໍ່ລຶບ — ຍັງເກັບໄວ້ໃນ template)"
                    }
                  >
                    {item.enabled === false ? (
                      <EyeOffIcon className="size-4 text-[#94a3b8]" />
                    ) : (
                      <EyeIcon className="size-4 text-[#16a34a]" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => removeChecklistItem(index)}
                    disabled={draft.items.length <= 1}
                    aria-label="Remove item"
                  >
                    <Trash2Icon className="size-4 text-red-600" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 border-t border-[#e2e8f0] dark:border-[#2d3348] pt-4">
          <div className="mb-3 flex items-center gap-2">
            <SmartphoneIcon className="size-4 text-[#4f46e5]" />
            <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
              ຕົວຢ່າງໜ້າຈໍມືຖື
            </h3>
            <span className="text-xs text-[#64748b]">Mobile preview</span>
          </div>
          <div className="mx-auto max-w-[340px] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] p-3">
            <p className="mb-2 text-xs font-bold text-[#1e293b] dark:text-white">
              {draft.nameLao || "—"}
            </p>
            {previewItems.length === 0 ? (
              <p className="text-xs text-[#94a3b8]">
                ບໍ່ມີລາຍການທີ່ເປີດໃຊ້
              </p>
            ) : (
              <div className="space-y-2">
                {previewItems.map((item, i) => (
                  <div
                    key={`preview-${item.key}-${i}`}
                    className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#16192a] p-2.5"
                  >
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 text-[10px] font-bold text-[#4f46e5]">
                        {i + 1}.
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-[#1e293b] dark:text-white">
                          {item.labelLao || item.key}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <Badge variant="secondary" className="text-[9px]">
                            {item.inputType}
                          </Badge>
                          {item.required && (
                            <Badge variant="outline" className="text-[9px]">
                              Required
                            </Badge>
                          )}
                          {item.blocksClearanceOnFail && (
                            <Badge className="bg-red-100 text-[9px] text-red-700 hover:bg-red-100">
                              Blocks
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-2 text-[10px] text-[#94a3b8]">
              ລາຍການທີ່ປິດໄວ້ຈະບໍ່ສະແດງໃນມືຖື
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default ManifestInspectionTemplatesTab;
