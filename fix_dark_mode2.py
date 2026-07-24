import re
import os

def fix_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    content = re.sub(r'border-\[#e2e8f0\](?!\s*dark:border)', r'border-[#e2e8f0] dark:border-[#2d3348]', content)
    content = re.sub(r'\bbg-white(?!\s*/)(?!\s*dark:bg)', r'bg-white dark:bg-[#1a1d2e]', content)
    content = re.sub(r'hover:bg-\[#f8fafc\](?!\s*dark:hover)', r'hover:bg-[#f8fafc] dark:hover:bg-[#232640]', content)
    content = re.sub(r'hover:bg-\[#eef2ff\](?!\s*dark:hover)', r'hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]', content)
    content = re.sub(r'\bbg-\[#f8fafc\](?!\s*dark:bg)', r'bg-[#f8fafc] dark:bg-[#0f111a]', content)
    content = re.sub(r'text-\[#334155\](?!\s*dark:text)', r'text-[#334155] dark:text-[#cbd5e1]', content)
    content = re.sub(r'text-\[#1e293b\](?!\s*dark:text)', r'text-[#1e293b] dark:text-white', content)
    content = re.sub(r'border-\[#c7d2fe\](?!\s*dark:border)', r'border-[#c7d2fe] dark:border-[#312e5f]', content)
    content = re.sub(r'\bbg-slate-50(?!\s*dark:bg)', r'bg-slate-50 dark:bg-[#0f111a]', content)
    content = re.sub(r'\bborder-slate-200(?!\s*dark:border)', r'border-slate-200 dark:border-[#2d3348]', content)
    content = re.sub(r'\bborder-slate-100(?!\s*dark:border)', r'border-slate-100 dark:border-[#2d3348]', content)
    content = re.sub(r'\btext-slate-900(?!\s*dark:text)', r'text-slate-900 dark:text-white', content)
    content = re.sub(r'text-\[#0f172a\](?!\s*dark:text)', r'text-[#0f172a] dark:text-white', content)
    content = re.sub(r'\bbg-white/60(?!\s*dark:bg)', r'bg-white/60 dark:bg-[#12141f]/60', content)

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)
    
    print(f"Fixed {filepath}")

files_to_fix = [
    "artifacts/admin/src/pages/OverviewPage.tsx",
    "artifacts/admin/src/pages/AuditLogPage.tsx",
    "artifacts/admin/src/pages/AuditTrailPage.tsx",
    "artifacts/admin/src/pages/CalculationDocumentPage.tsx",
    "artifacts/admin/src/pages/CertificateGenerationPage.tsx",
    "artifacts/admin/src/pages/CertificateVerificationPage.tsx",
    "artifacts/admin/src/pages/QuotaManagementPage.tsx"
]

for file in files_to_fix:
    if os.path.exists(file):
        fix_file(file)
