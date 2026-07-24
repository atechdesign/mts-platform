import { FolderOpenIcon } from "lucide-react";

/**
 * EmptyModuleStub
 * ---------------
 * Placeholder rendered in place of admin pages whose original implementation
 * has been stripped. The unified scaffold trims out hardcoded demo data so
 * each module shows only its title + an empty-state hint until a real
 * backend is wired up.
 */
export function EmptyModuleStub({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="flex-1 min-h-screen pt-20 px-6 pb-10 lg:pl-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-[#0f172a] dark:text-white">
            {title}
          </h1>
          {description && (
            <p className="mt-1 text-sm text-[#64748b] dark:text-[#94a3b8]">
              {description}
            </p>
          )}
        </div>

        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-16 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-full bg-[#eef2ff] dark:bg-[#312e81]/40 flex items-center justify-center mb-4">
            <FolderOpenIcon className="w-8 h-8 text-[#4f46e5] dark:text-[#a5b4fc]" />
          </div>
          <h2 className="text-lg font-semibold text-[#0f172a] dark:text-white mb-1">
            ຍັງບໍ່ມີຂໍ້ມູນໃນລະບົບ
          </h2>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8] max-w-md">
            ໂມດູນນີ້ຍັງບໍ່ມີຂໍ້ມູນສະແດງ. ຂໍ້ມູນຈະປະກົດເມື່ອມີການເຊື່ອມຕໍ່
            backend ຫຼື ຍ້າຍຂໍ້ມູນເຂົ້າລະບົບ.
          </p>
        </div>
      </div>
    </div>
  );
}

export default EmptyModuleStub;
