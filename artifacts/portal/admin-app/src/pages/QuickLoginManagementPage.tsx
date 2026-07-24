import { DataPage } from "@admin/components/DataPage";

interface QuickLogin {
  id: number;
  email: string;
  name?: string;
  role?: string;
  createdAt?: string;
  lastUsed?: string;
}

function QuickLoginManagementPage() {
  return (
    <DataPage<QuickLogin>
      title="Quick Login"
      subtitle="ບັນຊີ PIN-based ສຳລັບ login ໄວ"
      endpoint="/api/quick-login"
      columns={[
        { key: "id", label: "ID" },
        { key: "email", label: "Email" },
        { key: "name", label: "ຊື່" },
        { key: "role", label: "Role" },
        {
          key: "createdAt",
          label: "ສ້າງເມື່ອ",
          render: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—"),
        },
      ]}
    />
  );
}

export { QuickLoginManagementPage };
