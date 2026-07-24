"use client";

import { useCallback, useMemo, useState } from "react";
import { companyUsersService } from "../service/companyUsersService";
import { dialogConfirm, notification } from "@/shared/hooks/global";
import type {
  CompanyUser,
  CreateCompanyUserInput,
  UpdateCompanyUserInput,
} from "../types/companyUser";

export function useCompanyUsers() {
  const [users, setUsers] = useState<CompanyUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await companyUsersService.list();
      setUsers(Array.isArray(data) ? data : []);
    } catch (e: any) {
      // 401/session handling is done inside ApiClient. Surface other errors.
      await notification("error", e?.message || "ໂຫຼດຂໍ້ມູນຜູ້ໃຊ້ບໍ່ສຳເລັດ", 2500);
    } finally {
      setLoading(false);
    }
  }, []);

  // Returns the created user (incl. tempPassword when the server generated one)
  // so the caller can surface the temporary password, or null on failure.
  const createUser = useCallback(
    async (input: CreateCompanyUserInput): Promise<CompanyUser | null> => {
      try {
        const created = await companyUsersService.create(input);
        await notification("success", "ເພີ່ມຜູ້ໃຊ້ສຳເລັດ", 2000);
        await fetchUsers();
        return created;
      } catch (e: any) {
        await notification("error", e?.message || "ເພີ່ມຜູ້ໃຊ້ບໍ່ສຳເລັດ", 2500);
        return null;
      }
    },
    [fetchUsers],
  );

  const updateUser = useCallback(
    async (id: number, input: UpdateCompanyUserInput): Promise<boolean> => {
      try {
        await companyUsersService.update(id, input);
        await notification("success", "ບັນທຶກການແກ້ໄຂສຳເລັດ", 2000);
        await fetchUsers();
        return true;
      } catch (e: any) {
        await notification("error", e?.message || "ບັນທຶກບໍ່ສຳເລັດ", 2500);
        return false;
      }
    },
    [fetchUsers],
  );

  const deactivateUser = useCallback(
    async (user: CompanyUser): Promise<void> => {
      const ok = await dialogConfirm(
        "ປິດການນຳໃຊ້ຜູ້ໃຊ້ນີ້?",
        `${user.name} (${user.email}) ຈະບໍ່ສາມາດເຂົ້າສູ່ລະບົບໄດ້`,
        "warning",
      );
      if (!ok) return;
      try {
        await companyUsersService.deactivate(user.id);
        await notification("success", "ປິດການນຳໃຊ້ສຳເລັດ", 2000);
        await fetchUsers();
      } catch (e: any) {
        await notification("error", e?.message || "ດຳເນີນການບໍ່ສຳເລັດ", 2500);
      }
    },
    [fetchUsers],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.role?.toLowerCase().includes(q),
    );
  }, [users, search]);

  return {
    users: filtered,
    totalCount: users.length,
    loading,
    search,
    setSearch,
    fetchUsers,
    createUser,
    updateUser,
    deactivateUser,
  };
}
