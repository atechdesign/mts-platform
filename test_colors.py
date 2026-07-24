import re
import os

files = [
    "artifacts/admin/src/pages/QuotaManagementPage.tsx",
    "artifacts/admin/src/pages/OverviewPage.tsx",
    "artifacts/admin/src/pages/sections/EfficiencyRankingSection.tsx",
    "artifacts/admin/src/pages/sections/MainDashboardWrapperSection.tsx",
    "artifacts/admin/src/pages/sections/RiskAssessmentWrapperSection.tsx",
    "artifacts/admin/src/pages/AuditLogPage.tsx",
    "artifacts/admin/src/pages/AuditTrailPage.tsx",
    "artifacts/admin/src/pages/CalculationDocumentPage.tsx",
    "artifacts/admin/src/pages/CertificateGenerationPage.tsx",
    "artifacts/admin/src/pages/CertificateVerificationPage.tsx"
]

for file in files:
    if not os.path.exists(file):
        continue
    with open(file, 'r', encoding='utf-8') as f:
        lines = f.readlines()
        for i, line in enumerate(lines):
            # Check for bg-white without dark variant
            if "bg-white" in line and "dark:bg" not in line and "bg-white/" not in line:
                if 'print' in line or 'colorScheme: "light"' in line or 'backgroundColor: "#ffffff"' in line or 'tab === "salesNotice"' in line:
                    pass
                else:
                    print(f"{file}:{i+1} - bg-white: {line.strip()}")
            if "border-[#e2e8f0]" in line and "dark:border" not in line:
                if 'print' in line: pass
                else: print(f"{file}:{i+1} - border: {line.strip()}")
            if "text-slate-900" in line and "dark:text" not in line:
                print(f"{file}:{i+1} - text: {line.strip()}")
