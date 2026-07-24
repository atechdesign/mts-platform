import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { apiRequest } from "@admin/lib/queryClient";

function ChangePasswordPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (password !== confirm) throw new Error("ລະຫັດຜ່ານບໍ່ກົງກັນ");
      if (password.length < 8) throw new Error("ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 8 ຕົວ");
      const res = await apiRequest("POST", "/api/user-passwords", { email, password });
      return res.json();
    },
    onSuccess: () => {
      setMsg({ kind: "ok", text: "ປ່ຽນລະຫັດສຳເລັດ" });
      setPassword("");
      setConfirm("");
    },
    onError: (err: any) => {
      setMsg({ kind: "err", text: err?.message ?? "ຜິດພາດ" });
    },
  });

  return (
    <div className="flex-1 min-h-screen pt-20 px-6 pb-10 lg:pl-8">
      <div className="max-w-md mx-auto">
        <div className="mb-6 flex items-center gap-3">
          <Lock className="w-6 h-6 text-[#4f46e5]" />
          <h1 className="text-2xl font-semibold">Change Password</h1>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="bg-white rounded-2xl border border-[#e2e8f0] p-6 space-y-4"
        >
          <label className="block">
            <span className="text-sm font-medium mb-1 block">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium mb-1 block">ລະຫັດຜ່ານໃໝ່</span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium mb-1 block">ຢືນຢັນລະຫັດຜ່ານ</span>
            <input
              type="password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4f46e5]"
            />
          </label>
          {msg && (
            <div
              className={`text-sm p-3 rounded ${
                msg.kind === "ok"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-600"
              }`}
            >
              {msg.text}
            </div>
          )}
          <button
            type="submit"
            disabled={mutation.isPending}
            className="w-full py-2 bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-lg disabled:opacity-50"
          >
            {mutation.isPending ? "ກຳລັງປ່ຽນ..." : "ປ່ຽນລະຫັດຜ່ານ"}
          </button>
        </form>
      </div>
    </div>
  );
}

export { ChangePasswordPage };
