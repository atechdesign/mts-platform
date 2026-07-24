import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/useLanguage";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SignaturePadCanvas } from "./SignaturePadCanvas";
import { UploadIcon, PenLineIcon, StampIcon, Trash2Icon, SaveIcon, Loader2Icon } from "lucide-react";

type SignatureKind = "draw" | "upload";

export interface SignatureValue {
  signatureImage: string | null;
  signatureKind: SignatureKind | null;
  stampImage: string | null;
}

interface SignatureEnrollmentProps {
  /**
   * 'self'     → /api/me/signature (current user)
   * { userId } → admin edits an existing user's signature (self-saving)
   * 'draft'    → controlled capture with no API — for a not-yet-created user;
   *              the parent persists it once the account exists.
   */
  target: "self" | { userId: string | number } | "draft";
  onSaved?: () => void;
  /** Draft mode only: the controlled signature/stamp value. */
  value?: SignatureValue;
  /** Draft mode only: fired on every change so the parent can persist later. */
  onChange?: (value: SignatureValue) => void;
}

const EMPTY_SIGNATURE: SignatureValue = {
  signatureImage: null,
  signatureKind: null,
  stampImage: null,
};

// A checkerboard so transparent (drawn) signatures are visible in preview.
const CHECKER: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(45deg,#e5e7eb 25%,transparent 25%),linear-gradient(-45deg,#e5e7eb 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#e5e7eb 75%),linear-gradient(-45deg,transparent 75%,#e5e7eb 75%)",
  backgroundSize: "16px 16px",
  backgroundPosition: "0 0,0 8px,8px -8px,-8px 0",
  backgroundColor: "#fff",
  colorScheme: "light",
};

/** Downscale an uploaded image to a max dimension and return a PNG data URL. */
function fileToResizedPng(file: File, maxDim: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode failed"));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("no ctx"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function SignatureEnrollment({
  target,
  onSaved,
  value,
  onChange,
}: SignatureEnrollmentProps) {
  const { lo } = useLanguage();
  const { toast } = useToast();
  const isSelf = target === "self";
  const isDraft = target === "draft";
  const targetUserId =
    isSelf || isDraft ? null : (target as { userId: string | number }).userId;
  const signatureUrl = isSelf
    ? "/api/me/signature"
    : `/api/system-users/${targetUserId}/signature`;
  const putUrl = signatureUrl;

  const [internalState, setInternalState] =
    useState<SignatureValue>(EMPTY_SIGNATURE);
  const [tab, setTab] = useState<SignatureKind>("upload");
  const [loading, setLoading] = useState(target !== "draft");
  const [saving, setSaving] = useState(false);

  // In draft mode the parent owns the value (controlled); otherwise the
  // component keeps its own state and saves through its own button. Both paths
  // share the same `state` / `setState` names so the body below is identical.
  const state: SignatureValue = isDraft ? value ?? EMPTY_SIGNATURE : internalState;
  const setState = (
    updater: SignatureValue | ((s: SignatureValue) => SignatureValue),
  ) => {
    if (isDraft) {
      const next =
        typeof updater === "function"
          ? (updater as (s: SignatureValue) => SignatureValue)(state)
          : updater;
      onChange?.(next);
    } else {
      setInternalState(updater);
    }
  };
  const sigFileRef = useRef<HTMLInputElement | null>(null);
  const stampFileRef = useRef<HTMLInputElement | null>(null);

  // Preload the existing signature/stamp for BOTH self and admin-managed
  // targets so editing an already-enrolled approver shows their current image.
  useEffect(() => {
    if (isDraft) return; // draft mode has no server-side signature to preload
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const res = await apiRequest("GET", signatureUrl);
        const data = await res.json();
        if (cancelled) return;
        setState({
          signatureImage: data.signatureImage ?? null,
          signatureKind: (data.signatureKind as SignatureKind) ?? null,
          stampImage: data.stampImage ?? null,
        });
        if (data.signatureKind === "draw") setTab("draw");
      } catch {
        /* first-time users have no signature yet */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [signatureUrl, isDraft]);

  const onUploadSignature = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (sigFileRef.current) sigFileRef.current.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const dataUrl = await fileToResizedPng(file, 600);
      setState((s) => ({ ...s, signatureImage: dataUrl, signatureKind: "upload" }));
    } catch {
      toast({ title: lo ? "ອັບໂຫຼດຮູບບໍ່ສຳເລັດ" : "Failed to read image", variant: "destructive" });
    }
  };

  const onUploadStamp = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (stampFileRef.current) stampFileRef.current.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const dataUrl = await fileToResizedPng(file, 400);
      setState((s) => ({ ...s, stampImage: dataUrl }));
    } catch {
      toast({ title: lo ? "ອັບໂຫຼດຮູບບໍ່ສຳເລັດ" : "Failed to read image", variant: "destructive" });
    }
  };

  const save = async () => {
    if (!state.signatureImage) {
      toast({ title: lo ? "ກະລຸນາເພີ່ມລາຍເຊັນກ່ອນ" : "Add a signature first", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await apiRequest("PUT", putUrl, {
        signatureImage: state.signatureImage,
        signatureKind: state.signatureKind ?? "upload",
        stampImage: state.stampImage ?? undefined,
      });
      toast({ title: lo ? "ບັນທຶກລາຍເຊັນແລ້ວ" : "Signature saved" });
      onSaved?.();
    } catch (err: any) {
      toast({
        title: lo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed",
        description: err?.message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2Icon className="w-6 h-6 animate-spin text-[#4f46e5]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Signature ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {lo ? "ລາຍເຊັນ" : "Signature"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={tab} onValueChange={(v) => setTab(v as SignatureKind)}>
            <TabsList className="grid w-full grid-cols-2 max-w-sm">
              <TabsTrigger value="upload">
                <UploadIcon className="w-4 h-4 mr-1.5" />
                {lo ? "ອັບໂຫຼດຮູບ" : "Upload"}
              </TabsTrigger>
              <TabsTrigger value="draw">
                <PenLineIcon className="w-4 h-4 mr-1.5" />
                {lo ? "ວາດລາຍເຊັນ" : "Draw"}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="upload" className="pt-4">
              <input
                ref={sigFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={onUploadSignature}
              />
              <Button type="button" variant="outline" onClick={() => sigFileRef.current?.click()}>
                <UploadIcon className="w-4 h-4 mr-1.5" />
                {lo ? "ເລືອກໄຟລ໌ຮູບລາຍເຊັນ" : "Choose signature image"}
              </Button>
              <p className="text-xs text-muted-foreground mt-2">
                PNG / JPG / WebP · {lo ? "ສູງສຸດ 600 KB" : "max 600 KB"}
              </p>
            </TabsContent>

            <TabsContent value="draw" className="pt-4">
              <SignaturePadCanvas
                onChange={(dataUrl) =>
                  setState((s) => ({
                    ...s,
                    signatureImage: dataUrl,
                    signatureKind: dataUrl ? "draw" : s.signatureKind,
                  }))
                }
                clearLabel={lo ? "ລຶບ" : "Clear"}
              />
            </TabsContent>
          </Tabs>

          {state.signatureImage && (
            <div className="flex items-center gap-4">
              <div
                className="rounded-lg border p-2 inline-flex items-center justify-center"
                style={CHECKER}
              >
                <img
                  src={state.signatureImage}
                  alt="signature preview"
                  className="max-h-20 max-w-[240px] object-contain"
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setState((s) => ({ ...s, signatureImage: null, signatureKind: null }))
                }
              >
                <Trash2Icon className="w-4 h-4 mr-1.5" />
                {lo ? "ເອົາອອກ" : "Remove"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Stamp (optional) ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <StampIcon className="w-4 h-4" />
            {lo ? "ຕາປະທັບ (ຖ້າມີ)" : "Stamp (optional)"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={stampFileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={onUploadStamp}
          />
          <Button type="button" variant="outline" onClick={() => stampFileRef.current?.click()}>
            <UploadIcon className="w-4 h-4 mr-1.5" />
            {lo ? "ເລືອກໄຟລ໌ຮູບຕາປະທັບ" : "Choose stamp image"}
          </Button>
          {state.stampImage && (
            <div className="flex items-center gap-4">
              <div className="rounded-lg border p-2 inline-flex" style={CHECKER}>
                <img
                  src={state.stampImage}
                  alt="stamp preview"
                  className="max-h-20 max-w-[160px] object-contain"
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setState((s) => ({ ...s, stampImage: null }))}
              >
                <Trash2Icon className="w-4 h-4 mr-1.5" />
                {lo ? "ເອົາອອກ" : "Remove"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {!isDraft && (
        <div className="flex justify-end">
          <Button onClick={save} disabled={saving || !state.signatureImage}>
            {saving ? (
              <Loader2Icon className="w-4 h-4 mr-1.5 animate-spin" />
            ) : (
              <SaveIcon className="w-4 h-4 mr-1.5" />
            )}
            {lo ? "ບັນທຶກ" : "Save"}
          </Button>
        </div>
      )}
    </div>
  );
}
