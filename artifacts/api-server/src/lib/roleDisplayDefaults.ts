export type DefaultRoleDisplayLabel = {
  roleName: string;
  displayNameLao: string;
  displayNameEn: string;
  isSystem: boolean;
};

export const DEFAULT_ROLE_DISPLAY_LABELS: DefaultRoleDisplayLabel[] = [
  {
    roleName: "super_admin",
    displayNameLao: "ຜູ້ດູແລລະບົບສູງສຸດ",
    displayNameEn: "Super Admin",
    isSystem: true,
  },
  {
    roleName: "admin",
    displayNameLao: "ຜູ້ດູແລລະບົບ",
    displayNameEn: "Admin",
    isSystem: true,
  },
  {
    roleName: "officer",
    displayNameLao: "ພະນັກງານ",
    displayNameEn: "Officer",
    isSystem: true,
  },
  {
    roleName: "company",
    displayNameLao: "ບໍລິສັດ",
    displayNameEn: "Company",
    isSystem: true,
  },
  {
    roleName: "company_admin",
    displayNameLao: "ຜູ້ດູແລບໍລິສັດ",
    displayNameEn: "Company Admin",
    isSystem: true,
  },
  {
    roleName: "company_user",
    displayNameLao: "ຜູ້ໃຊ້ບໍລິສັດ",
    displayNameEn: "Company User",
    isSystem: true,
  },
  {
    roleName: "operator",
    displayNameLao: "ຜູ້ປະກອບການ",
    displayNameEn: "Operator",
    isSystem: true,
  },
  {
    roleName: "operator_admin",
    displayNameLao: "ຜູ້ດູແລຜູ້ປະກອບການ",
    displayNameEn: "Operator Admin",
    isSystem: true,
  },
  {
    roleName: "checkpoint_officer",
    displayNameLao: "ເຈົ້າໜ້າທີ່ດ່ານ",
    displayNameEn: "Checkpoint Officer",
    isSystem: true,
  },
  {
    roleName: "wim_officer",
    displayNameLao: "ພະນັກງານ WIM",
    displayNameEn: "WIM Officer",
    isSystem: true,
  },
  {
    roleName: "asset_director",
    displayNameLao: "ຫົວໜ້າກົມຊັບສິນ",
    displayNameEn: "Asset Director",
    isSystem: true,
  },
  {
    roleName: "customs_director",
    displayNameLao: "ຫົວໜ້າກົມພາສີ",
    displayNameEn: "Customs Director",
    isSystem: true,
  },
  {
    roleName: "geology_director",
    displayNameLao: "ຫົວໜ້າກົມບໍ່ແຮ່",
    displayNameEn: "Mines Director",
    isSystem: true,
  },
  {
    roleName: "tax_director",
    displayNameLao: "ຫົວໜ້າກົມສ່ວຍສາອາກອນ",
    displayNameEn: "Tax Director",
    isSystem: true,
  },
];
