import { useState, useEffect, useRef } from "react";
import {
  CameraIcon,
  Loader2Icon,
  Trash2Icon,
  SaveIcon,
  MailIcon,
  PhoneIcon,
  BuildingIcon,
  UserIcon,
  ShieldIcon,
} from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Badge } from "@admin/components/ui/badge";
import { useLanguage } from "@admin/lib/useLanguage";
import laoEmblemAsset from "@admin/assets/image_1772624604077.png";
import { assetUrl } from "@admin/lib/assetUrl";

const laoEmblemPath = assetUrl(laoEmblemAsset);
import { useProfile } from "../api/useProfile";

export function ProfileForm() {
  const { language } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const { 
    userData, 
    loading, 
    saving, 
    uploadingImage, 
    loadProfile, 
    updateProfile, 
    uploadProfileImage, 
    removeProfileImage 
  } = useProfile();

  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editDepartment, setEditDepartment] = useState("");

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (userData) {
      setEditName(userData.name || "");
      setEditPhone(userData.phone || "");
      setEditDepartment(userData.department || "");
    }
  }, [userData]);

  const handleSave = async () => {
    await updateProfile({
      name: editName,
      phone: editPhone,
      department: editDepartment,
    });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userData) return;
    if (!file.type.startsWith("image/")) return;
    if (file.size > 5 * 1024 * 1024) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement("canvas");
        const maxSize = 300;
        let w = img.width;
        let h = img.height;
        if (w > maxSize || h > maxSize) {
          if (w > h) {
            h = Math.round((h * maxSize) / w);
            w = maxSize;
          } else {
            w = Math.round((w * maxSize) / h);
            h = maxSize;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        await uploadProfileImage(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2Icon className="w-8 h-8 text-[#4f46e5] animate-spin" />
      </div>
    );
  }

  if (!userData) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className=" text-[#94a3b8]">
          {language === "lo" ? "ບໍ່ພົບຂໍ້ມູນຜູ້ໃຊ້" : "User not found"}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#0f111a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
      <div className="bg-gradient-to-b from-[#f0eeff] to-white dark:from-[#1a1640] dark:to-[#0f111a] pt-8 pb-6 flex flex-col items-center px-6">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleImageUpload}
          data-testid="input-profile-image-page"
        />
        <div className="relative group mb-4">
          <div className="w-[140px] h-[140px] rounded-full overflow-hidden border-4 border-[#deddff] dark:border-[#3f3b7a] bg-white dark:bg-[#16192a]">
            {userData.profileImage ? (
              <img
                src={userData.profileImage}
                alt={userData.name}
                className="w-full h-full object-cover"
                data-testid="img-profile-page"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-3">
                <img
                  src={laoEmblemPath}
                  alt="ກາໝາຍແຫ່ງຊາດ"
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            {uploadingImage && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-full">
                <Loader2Icon className="w-8 h-8 text-white animate-spin" />
              </div>
            )}
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingImage}
            className="absolute bottom-1 right-1 w-9 h-9 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white flex items-center justify-center border-2 border-white dark:border-[#0f111a] transition-colors disabled:opacity-50"
            data-testid="button-change-profile-image-page"
          >
            <CameraIcon className="w-4 h-4" />
          </button>
          {userData.profileImage && (
            <button
              onClick={removeProfileImage}
              disabled={uploadingImage}
              className="absolute top-1 right-1 w-7 h-7 rounded-full bg-[#ef4444] hover:bg-[#dc2626] text-white flex items-center justify-center border-2 border-white dark:border-[#0f111a] transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
              data-testid="button-remove-profile-image-page"
            >
              <Trash2Icon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <h2 className=" font-bold text-xl text-[#202020] dark:text-[#e2e8f0] text-center">
          {userData.name}
        </h2>
        <Badge className="mt-2 px-3 py-0.5 bg-[#eef2ff] hover:bg-[#eef2ff] dark:bg-[#312e5f] dark:hover:bg-[#312e5f] text-[#4f46e5] dark:text-[#a5b4fc] rounded-md  text-xs border border-[#deddff] dark:border-[#3f3b7a]">
          {userData.role}
        </Badge>
      </div>

      <div className="px-6 py-5 space-y-4">
        <p className=" text-xs text-[#94a3b8] uppercase tracking-wide">
          {language === "lo" ? "ຂໍ້ມູນສ່ວນບຸກຄົນ" : "Personal Information"}
        </p>

        <div className="space-y-3">
          <div>
            <label className=" text-xs text-[#64748b] dark:text-[#94a3b8] mb-1 block">
              {language === "lo" ? "ຊື່ ແລະ ນາມສະກຸນ" : "Full Name"}
            </label>
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348]">
              <UserIcon className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc] shrink-0" />
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="flex-1 bg-transparent  text-sm text-[#202020] dark:text-[#e2e8f0] outline-none"
                data-testid="input-profile-name"
              />
            </div>
          </div>

          <div>
            <label className=" text-xs text-[#64748b] dark:text-[#94a3b8] mb-1 block">
              {language === "lo" ? "ອີເມວ" : "Email"}
            </label>
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#f1f5f9] dark:bg-[#111427] border border-[#e2e8f0] dark:border-[#2d3348]">
              <MailIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
              <span className=" text-sm text-[#94a3b8] truncate">
                {userData.email}
              </span>
            </div>
          </div>

          <div>
            <label className=" text-xs text-[#64748b] dark:text-[#94a3b8] mb-1 block">
              {language === "lo" ? "ເບີໂທ" : "Phone"}
            </label>
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348]">
              <PhoneIcon className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc] shrink-0" />
              <input
                type="text"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="flex-1 bg-transparent  text-sm text-[#202020] dark:text-[#e2e8f0] outline-none"
                placeholder={
                  language === "lo" ? "020 XX XXX XXX" : "Phone number"
                }
                data-testid="input-profile-phone"
              />
            </div>
          </div>

          <div>
            <label className=" text-xs text-[#64748b] dark:text-[#94a3b8] mb-1 block">
              {language === "lo" ? "ພະແນກ" : "Department"}
            </label>
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348]">
              <BuildingIcon className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc] shrink-0" />
              <input
                type="text"
                value={editDepartment}
                onChange={(e) => setEditDepartment(e.target.value)}
                className="flex-1 bg-transparent  text-sm text-[#202020] dark:text-[#e2e8f0] outline-none"
                placeholder={language === "lo" ? "ພະແນກ" : "Department"}
                data-testid="input-profile-department"
              />
            </div>
          </div>

          <div>
            <label className=" text-xs text-[#64748b] dark:text-[#94a3b8] mb-1 block">
              {language === "lo" ? "ບົດບາດ" : "Role"}
            </label>
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#f1f5f9] dark:bg-[#111427] border border-[#e2e8f0] dark:border-[#2d3348]">
              <ShieldIcon className="w-4 h-4 text-[#94a3b8] shrink-0" />
              <span className=" text-sm text-[#94a3b8]">
                {userData.role}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 pb-6">
        <Button
          onClick={handleSave}
          disabled={saving}
          className="w-full bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl h-11  text-sm gap-2"
          data-testid="button-save-profile"
        >
          {saving ? (
            <Loader2Icon className="w-4 h-4 animate-spin" />
          ) : (
            <SaveIcon className="w-4 h-4" />
          )}
          {language === "lo" ? "ບັນທຶກ" : "Save"}
        </Button>
      </div>
    </div>
  );
}
