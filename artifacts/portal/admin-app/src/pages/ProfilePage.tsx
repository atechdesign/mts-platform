import { useQuery } from "@tanstack/react-query";
import { User, RefreshCcw } from "lucide-react";

interface MeResponse {
  success?: boolean;
  user?: {
    id?: number | string;
    name?: string;
    email?: string;
    role?: string;
    department?: string;
    profileImage?: string | null;
    category?: string;
    status?: string;
  };
}

function ProfilePage() {
  // Prefer the live profile from /api/auth/me — falls back to localStorage
  // mts_auth (set on login) if the request fails (e.g. backend down or
  // session expired but page still mounted).
  const { data, isLoading, isError, refetch, isFetching } = useQuery<MeResponse>({
    queryKey: ["/api/auth/me"],
    staleTime: 60_000,
  });

  const liveUser = data?.user;
  let fallback: MeResponse["user"] | null = null;
  if (!liveUser && typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (raw) fallback = JSON.parse(raw);
    } catch {
      /* ignore */
    }
  }
  const user = liveUser ?? fallback ?? null;

  return (
    <div className="flex-1 min-h-screen pt-20 px-6 pb-10 lg:pl-8">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">My Profile</h1>
            <p className="mt-1 text-sm text-[#64748b]">
              ຂໍ້ມູນບັນຊີຜູ້ໃຊ້ປັດຈຸບັນ ({liveUser ? "live" : "cached"})
            </p>
          </div>
          <button
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-[#e2e8f0] hover:bg-[#f8fafc]"
            disabled={isFetching}
          >
            <RefreshCcw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            ໂຫລດໃໝ່
          </button>
        </div>

        {isLoading && !user ? (
          <div className="p-12 text-center text-[#64748b]">ກຳລັງໂຫລດ...</div>
        ) : isError && !user ? (
          <div className="p-12 text-center text-rose-600">
            ໂຫລດຂໍ້ມູນບໍ່ສຳເລັດ ກະລຸນາ login ໃໝ່
          </div>
        ) : user ? (
          <div className="bg-white rounded-2xl border border-[#e2e8f0] p-6">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 rounded-full bg-[#eef2ff] flex items-center justify-center overflow-hidden">
                {user.profileImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.profileImage}
                    alt={user.name ?? "User"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-8 h-8 text-[#4f46e5]" />
                )}
              </div>
              <div>
                <div className="text-lg font-semibold">{user.name ?? "—"}</div>
                <div className="text-sm text-[#64748b]">{user.email ?? "—"}</div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <Row label="Role" value={user.role} />
              <Row label="Department" value={user.department} />
              <Row label="Category" value={user.category} />
              <Row label="Status" value={user.status} />
              <Row label="ID" value={user.id} mono />
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-[#64748b]">
            ບໍ່ມີຂໍ້ມູນບັນຊີ — ກະລຸນາ login ກ່ອນ
          </div>
        )}
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  mono = false,
}: {
  label: string;
  value?: unknown;
  mono?: boolean;
}) {
  return (
    <div>
      <div className="text-xs text-[#64748b]">{label}</div>
      <div className={mono ? "font-mono text-xs" : ""}>
        {value != null && value !== "" ? String(value) : "—"}
      </div>
    </div>
  );
}

export { ProfilePage };
