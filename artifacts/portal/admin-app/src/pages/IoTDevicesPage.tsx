import { DataPage } from "@admin/components/DataPage";

interface IotDevice {
  id: number;
  deviceId?: string;
  type?: string;
  label?: string;
  siteId?: number;
  location?: string;
  status?: string;
  lastSeenAt?: string;
}

function IoTDevicesPage() {
  return (
    <DataPage<IotDevice>
      title="IoT Devices"
      subtitle="ອຸປະກອນ IoT ໃນພື້ນທີ່ບໍ່ແຮ່ (sensor / actuator)"
      endpoint="/api/iot/devices"
      columns={[
        { key: "id", label: "ID" },
        { key: "deviceId", label: "Device ID", className: "font-mono text-xs" },
        { key: "type", label: "ປະເພດ" },
        { key: "label", label: "ຊື່" },
        { key: "location", label: "ສະຖານທີ່" },
        {
          key: "status",
          label: "ສະຖານະ",
          render: (r) => (
            <span
              className={`inline-flex px-2 py-0.5 rounded-full text-xs ${
                r.status === "active"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {r.status ?? "—"}
            </span>
          ),
        },
        {
          key: "lastSeenAt",
          label: "Online ຫຼ້າສຸດ",
          render: (r) => (r.lastSeenAt ? new Date(r.lastSeenAt).toLocaleString() : "—"),
        },
      ]}
    />
  );
}

export { IoTDevicesPage };
