import re
with open("artifacts/admin/src/pages/QuotaManagementPage.tsx", "r") as f:
    lines = f.readlines()
for i, line in enumerate(lines):
    # If it contains bg-white but not dark:bg
    if "bg-white" in line and "dark:bg" not in line and "bg-white/" not in line:
        print(f"{i+1}: {line.strip()}")
    if "border-[#e2e8f0]" in line and "dark:border" not in line:
        print(f"border {i+1}: {line.strip()}")
