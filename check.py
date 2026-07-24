import re

def check_missing(file_path):
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    lines = content.split('\n')
    missing_bg = []
    missing_text = []
    missing_border = []
    
    for i, line in enumerate(lines):
        # find bg-white not followed by dark:bg
        if re.search(r'\bbg-white(?!\s*/)(?![^"\'`]*dark:bg)', line):
            missing_bg.append((i+1, line.strip()))
        
        # text-slate-900 not followed by dark:text
        if re.search(r'\btext-slate-900(?![^"\'`]*dark:text)', line):
            missing_text.append((i+1, line.strip()))
            
        # border-[#e2e8f0] not followed by dark:border
        if re.search(r'border-\[#e2e8f0\](?![^"\'`]*dark:border)', line):
            missing_border.append((i+1, line.strip()))

    return missing_bg, missing_text, missing_border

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
    "artifacts/admin/src/pages/CertificateVerificationPage.tsx",
]

for file in files:
    try:
        b, t, bo = check_missing(file)
        if b or t or bo:
            print(f"--- {file} ---")
            for line_no, line in b[:3]: print(f"bg: {line_no}: {line}")
            for line_no, line in t[:3]: print(f"text: {line_no}: {line}")
            for line_no, line in bo[:3]: print(f"border: {line_no}: {line}")
    except Exception as e:
        print(f"Error reading {file}: {e}")
